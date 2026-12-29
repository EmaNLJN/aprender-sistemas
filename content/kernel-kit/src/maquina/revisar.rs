// Antes de usar cada función tuya, el kernel la prueba con unos ejemplos.
// Si alguno no da, lo dice y se detiene: es más amable que reiniciarse sin explicar nada.
use super::pantalla::{self, BLANCO, ROJO};
use super::programas::{ENSAYO, LLAMADA};
use super::{decir, detener};
use crate::tu_kernel::*;
use core::fmt::{Arguments, Debug};
use core::sync::atomic::Ordering::Relaxed;

fn pedir<T: PartialEq + Debug>(etapa: u8, llamada: Arguments, entrego: T, esperado: T) {
    if entrego == esperado {
        return;
    }
    pantalla::usar_letra_de_repuesto();
    decir!(ROJO, "\nEtapa {etapa}: {llamada}\n");
    decir!(
        BLANCO,
        "   entregó         {entrego:?}\n   y se esperaba   {esperado:?}\n"
    );
    detener();
}

pub fn etapa_1() {
    let mut lugares = [0; 8];
    poner_letra(&mut lugares, 3, b'K', 14);
    let esperado = [0, 0, 0, 0, 0, 0, 75, 14];
    pedir(
        1,
        format_args!("poner_letra(pantalla, 3, b'K', 14)"),
        lugares,
        esperado,
    );
}

pub fn etapa_2() {
    pedir(2, format_args!("permisos(0, true)"), permisos(0, true), 154);
    pedir(
        2,
        format_args!("permisos(0, false)"),
        permisos(0, false),
        146,
    );
    pedir(2, format_args!("permisos(3, true)"), permisos(3, true), 250);
    pedir(
        2,
        format_args!("permisos(3, false)"),
        permisos(3, false),
        242,
    );
}

pub fn etapa_3() {
    pedir(3, format_args!("partir(65537)"), partir(65537), [1, 1, 0]);
    pedir(
        3,
        format_args!("partir(4295098371)"),
        partir(4295098371),
        [3, 2, 1],
    );
}

pub fn etapa_4() {
    pedir(
        4,
        format_args!("permisos_de_pagina(0)"),
        permisos_de_pagina(0),
        3,
    );
    pedir(
        4,
        format_args!("permisos_de_pagina(1)"),
        permisos_de_pagina(1),
        7,
    );
    pedir(
        4,
        format_args!("permisos_de_pagina(2)"),
        permisos_de_pagina(2),
        0,
    );
    pedir(
        4,
        format_args!("permisos_de_pagina(511)"),
        permisos_de_pagina(511),
        0,
    );
}

pub fn etapa_5() {
    let inmenso = u64::MAX;
    ENSAYO.store(true, Relaxed);
    for (numero, desde, cuantas, esperado) in [
        (9, 2097152, 8, None),
        (1, 1048576, 8, None),
        (1, 4194300, 5, None),
        (1, 2097152, inmenso, None),
        (1, inmenso, 2, None),
        (1, 2097152, 3, Some(3)),
        (1, 4194296, 8, Some(8)),
    ] {
        LLAMADA.store(false, Relaxed);
        let entrego = atender_pedido(numero, desde, cuantas);
        let llamada = format_args!("atender_pedido({numero}, {desde}, {cuantas})");
        pedir(5, llamada, entrego, esperado);
        pedir(
            5,
            format_args!("¿{llamada} llama a mostrar_memoria?"),
            LLAMADA.load(Relaxed),
            esperado.is_some(),
        );
    }
    ENSAYO.store(false, Relaxed);
}

pub fn etapa_6() {
    pedir(
        6,
        format_args!("cerrar_y_seguir(35)"),
        cerrar_y_seguir(35),
        true,
    );
    pedir(
        6,
        format_args!("cerrar_y_seguir(8)"),
        cerrar_y_seguir(8),
        false,
    );
}
