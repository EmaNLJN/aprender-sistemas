// La lista de timbres, y qué se hace cuando suena cada uno.
use super::{escribir_puerto, programas, tabla::Direccion, teclado};
use crate::tu_kernel::partir;
use core::arch::asm;
use core::sync::atomic::{AtomicU64, Ordering::Relaxed};

pub const RELOJ: u64 = 32;
pub const TECLADO: u64 = 33;
pub const PEDIDO: u64 = 128;

unsafe extern "C" {
    static puertas: [u64; 35];
}

static mut LISTA: [[u64; 2]; 256] = [[0; 2]; 256];
static TICS: AtomicU64 = AtomicU64::new(0);

// Lo que queda en la pila cuando suena un timbre: los registros del que estaba corriendo.
#[repr(C)]
pub struct Interrumpido {
    otros: [u64; 9],
    pub rdi: u64,
    pub rsi: u64,
    mas: [u64; 3],
    pub rax: u64,
    pub numero: u64,
    pub codigo: u64,
    pub orden: u64,
    pub quien: u64,
}

pub fn preparar() {
    unsafe {
        for i in 0..35 {
            let numero = if i == 34 { PEDIDO } else { i as u64 };
            // Los programas sólo pueden tocar el timbre de los pedidos.
            let tipo = if numero == PEDIDO { 0xEE } else { 0x8E };
            let [baja, media, alta] = partir(puertas[i]);
            LISTA[numero as usize] = [baja | 0x08 << 16 | tipo << 40 | media << 48, alta];
        }
        let direccion = Direccion {
            largo: 4095,
            desde: &raw const LISTA as u64,
        };
        asm!("lidt [{}]", in(reg) &direccion);
    }
    // Los aparatos avisan con los timbres 32 en adelante. Por ahora, sólo el reloj.
    for (puerto, valor) in [
        (0x20, 0x11),
        (0x21, 32),
        (0x21, 4),
        (0x21, 1),
        (0x21, 0b1111_1110),
    ] {
        escribir_puerto(puerto, valor);
    }
    for (puerto, valor) in [(0xA0, 0x11), (0xA1, 40), (0xA1, 2), (0xA1, 1), (0xA1, 0xFF)] {
        escribir_puerto(puerto, valor);
    }
    // El reloj, a unos 20 tics por segundo.
    let cada = 1193182 / 20;
    escribir_puerto(0x43, 0x36);
    escribir_puerto(0x40, (cada % 256) as u8);
    escribir_puerto(0x40, (cada / 256) as u8);
    unsafe { asm!("sti") }
}

pub fn esperar(tics: u64) {
    let hasta = TICS.load(Relaxed) + tics;
    while TICS.load(Relaxed) < hasta {
        unsafe { asm!("hlt") }
    }
}

#[unsafe(no_mangle)]
extern "C" fn sono(interrumpido: &mut Interrumpido) {
    match interrumpido.numero {
        RELOJ => {
            TICS.fetch_add(1, Relaxed);
            ya_atendi();
        }
        TECLADO => {
            teclado::llego_una_tecla();
            ya_atendi();
        }
        PEDIDO => programas::hizo_un_pedido(interrumpido),
        _ => programas::fallo(interrumpido),
    }
}

// Sin este aviso, los aparatos no vuelven a tocar.
fn ya_atendi() {
    escribir_puerto(0x20, 0x20);
}
