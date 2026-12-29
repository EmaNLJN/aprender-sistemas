// Todo lo de esta carpeta ya está hecho. Es la parte que habla con el procesador:
// no hace falta leerla para completar las etapas, y vale la pena espiarla después.
use core::arch::{asm, global_asm};

pub mod paginas;
pub mod pantalla;
pub mod programas;
pub mod revisar;
pub mod tabla;
pub mod teclado;
pub mod timbres;

global_asm!(include_str!("arranque.s"), options(raw));
global_asm!(include_str!("timbres.s"), options(raw));
global_asm!(include_str!("programas.s"), options(raw));

// Escribe con un color en la pantalla de QEMU, y también en la terminal.
macro_rules! decir {
    ($color:expr, $($texto:tt)*) => {
        $crate::maquina::pantalla::escribir($color, format_args!($($texto)*))
    };
}
pub(crate) use decir;

// Los puertos son otra forma de hablar con los aparatos: el reloj, el teclado, la terminal.
pub fn escribir_puerto(puerto: u16, valor: u8) {
    unsafe { asm!("out dx, al", in("dx") puerto, in("al") valor) }
}

pub fn leer_puerto(puerto: u16) -> u8 {
    let valor: u8;
    unsafe { asm!("in al, dx", in("dx") puerto, out("al") valor) }
    valor
}

pub fn detener() -> ! {
    loop {
        unsafe { asm!("cli", "hlt") }
    }
}

#[panic_handler]
fn se_freno(aviso: &core::panic::PanicInfo) -> ! {
    pantalla::usar_letra_de_repuesto();
    decir!(pantalla::ROJO, "\nEl kernel se frenó");
    if let Some(lugar) = aviso.location() {
        decir!(
            pantalla::ROJO,
            " en {}, línea {}",
            lugar.file(),
            lugar.line()
        );
    }
    decir!(pantalla::BLANCO, "\n{}\n", aviso.message());
    detener();
}
