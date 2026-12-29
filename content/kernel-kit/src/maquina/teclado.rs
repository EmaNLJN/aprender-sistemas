// El teclado manda un número por cada tecla. Esta tabla es para un teclado con la Z abajo a la izquierda.
use super::pantalla::BLANCO;
use super::{decir, escribir_puerto, leer_puerto};
use core::arch::asm;

const LETRAS: &str = "??1234567890-=??qwertyuiop[]\n?asdfghjkl;'??\\zxcvbnm,./??? ";

pub fn atender() -> ! {
    // Si apretaste algo antes de tiempo, esa tecla sigue ahí, y no deja pasar a las demás.
    while leer_puerto(0x64) & 1 != 0 {
        leer_puerto(0x60);
    }
    // El reloj, y ahora también el teclado.
    escribir_puerto(0x21, 0b1111_1100);
    loop {
        unsafe { asm!("hlt") }
    }
}

pub fn llego_una_tecla() {
    let codigo = leer_puerto(0x60) as usize;
    if let Some(letra) = LETRAS.chars().nth(codigo) {
        if letra != '?' {
            decir!(BLANCO, "{letra}");
        }
    }
}
