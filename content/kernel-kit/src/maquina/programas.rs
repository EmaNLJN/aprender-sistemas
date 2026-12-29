// Bajar a ring 3, y todo lo que puede hacer subir a un programa: un pedido o una falla.
use super::pantalla::{AMARILLO, BLANCO, GRIS, ROJO};
use super::timbres::Interrumpido;
use super::{decir, detener};
use crate::tu_kernel::{atender_pedido, cerrar_y_seguir};
use core::arch::asm;
use core::sync::atomic::{AtomicBool, Ordering::Relaxed};

// La página 1, entera, es la memoria de los programas.
pub const DESDE: u64 = 2097152;
pub const HASTA: u64 = 4194304;

unsafe extern "C" {
    fn correr_en_ring_3(orden: u64, pila: u64);
    fn volver_al_kernel() -> !;
    #[link_name = "amable"]
    static AMABLE: u8;
    #[link_name = "tramposo"]
    static TRAMPOSO: u8;
}

// Mientras el kernel prueba tu función no se muestra nada: sólo se anota si la llamaste.
pub static ENSAYO: AtomicBool = AtomicBool::new(false);
pub static LLAMADA: AtomicBool = AtomicBool::new(false);

pub fn amable() -> u64 {
    &raw const AMABLE as u64
}

pub fn tramposo() -> u64 {
    &raw const TRAMPOSO as u64
}

pub fn correr(orden: u64) {
    unsafe { correr_en_ring_3(orden, HASTA) }
}

pub fn mostrar_memoria(desde: u64, cuantas: u64) {
    LLAMADA.store(true, Relaxed);
    if ENSAYO.load(Relaxed) {
        return;
    }
    let letras = unsafe { core::slice::from_raw_parts(desde as *const u8, cuantas as usize) };
    decir!(
        BLANCO,
        "   {}",
        core::str::from_utf8(letras).unwrap_or("(no son letras)\n")
    );
}

pub fn hizo_un_pedido(interrumpido: &mut Interrumpido) {
    const TERMINE: u64 = 0;
    if interrumpido.rax == TERMINE {
        unsafe { volver_al_kernel() }
    }
    let respuesta = atender_pedido(interrumpido.rax, interrumpido.rdi, interrumpido.rsi);
    // Un registro no puede guardar None: los programas reciben un -1.
    interrumpido.rax = respuesta.unwrap_or(u64::MAX);
}

pub fn fallo(interrumpido: &Interrumpido) {
    let direccion: u64;
    unsafe { asm!("mov {}, cr2", out(reg) direccion) }
    decir!(ROJO, "   Sonó el timbre {}", interrumpido.numero);
    if interrumpido.numero == 14 {
        decir!(ROJO, ": alguien tocó la casa {direccion}, y no podía");
    }
    decir!(GRIS, "\n");
    if cerrar_y_seguir(interrumpido.quien) {
        decir!(AMARILLO, "   Era un programa. Lo cierro, y sigo.\n");
        unsafe { volver_al_kernel() }
    }
    decir!(ROJO, "   Era el kernel. No puedo seguir.\n");
    detener();
}
