// La pantalla de texto: 80 letras por 25 renglones, a partir de la casa 0xB8000 de la memoria.
use super::{escribir_puerto, leer_puerto};
use crate::tu_kernel;
use core::fmt::{self, Write};
use core::sync::atomic::{AtomicBool, AtomicUsize, Ordering::Relaxed};

const ANCHO: usize = 80;
const LUGARES: usize = ANCHO * 25;

pub const GRIS: u8 = 7;
pub const VERDE: u8 = 10;
pub const ROJO: u8 = 12;
pub const AMARILLO: u8 = 14;
pub const BLANCO: u8 = 15;

static CURSOR: AtomicUsize = AtomicUsize::new(0);
static DE_REPUESTO: AtomicBool = AtomicBool::new(false);

fn memoria() -> &'static mut [u8] {
    unsafe { core::slice::from_raw_parts_mut(0xB8000 as *mut u8, LUGARES * 2) }
}

pub fn borrar() {
    for lugar in 0..LUGARES {
        poner(lugar, b' ', GRIS);
    }
    mover(0);
}

pub fn escribir(color: u8, texto: fmt::Arguments) {
    let _ = Lapiz { color }.write_fmt(texto);
}

// Si el kernel se frena, los avisos no pueden depender de tu función.
pub fn usar_letra_de_repuesto() {
    DE_REPUESTO.store(true, Relaxed);
    if CURSOR.load(Relaxed) == 0 {
        borrar();
    }
}

struct Lapiz {
    color: u8,
}

impl Write for Lapiz {
    fn write_str(&mut self, texto: &str) -> fmt::Result {
        for letra in texto.chars() {
            a_la_pantalla(letra, self.color);
        }
        for parte in texto.bytes() {
            a_la_terminal(parte);
        }
        Ok(())
    }
}

fn a_la_pantalla(letra: char, color: u8) {
    let mut lugar = CURSOR.load(Relaxed);
    if letra == '\n' {
        lugar = (lugar / ANCHO + 1) * ANCHO;
    } else {
        poner(lugar, numero_de(letra), color);
        lugar += 1;
    }
    if lugar >= LUGARES {
        memoria().copy_within(ANCHO * 2.., 0);
        lugar -= ANCHO;
        for vacio in LUGARES - ANCHO..LUGARES {
            poner(vacio, b' ', GRIS);
        }
    }
    mover(lugar);
}

fn poner(lugar: usize, letra: u8, color: u8) {
    if DE_REPUESTO.load(Relaxed) {
        memoria()[lugar * 2..lugar * 2 + 2].copy_from_slice(&[letra, color]);
    } else {
        tu_kernel::poner_letra(memoria(), lugar, letra, color);
    }
}

// Además de recordar el lugar, mueve la rayita que titila.
fn mover(lugar: usize) {
    CURSOR.store(lugar, Relaxed);
    escribir_puerto(0x3D4, 14);
    escribir_puerto(0x3D5, (lugar / 256) as u8);
    escribir_puerto(0x3D4, 15);
    escribir_puerto(0x3D5, (lugar % 256) as u8);
}

// La pantalla es anterior a los números que usamos hoy para las letras con tilde.
fn numero_de(letra: char) -> u8 {
    match letra {
        ' '..='~' => letra as u8,
        'á' => 160,
        'é' => 130,
        'í' => 161,
        'ó' => 162,
        'ú' => 163,
        'ü' => 129,
        'ñ' => 164,
        'É' => 144,
        'Ü' => 154,
        'Ñ' => 165,
        // Éstas no existen en esa pantalla: van sin tilde.
        'Á' => b'A',
        'Í' => b'I',
        'Ó' => b'O',
        'Ú' => b'U',
        '¿' => 168,
        '¡' => 173,
        '«' => 174,
        '»' => 175,
        _ => b'?',
    }
}

fn a_la_terminal(parte: u8) {
    const PUERTO: u16 = 0x3F8;
    while leer_puerto(PUERTO + 5) & 32 == 0 {}
    escribir_puerto(PUERTO, parte);
}
