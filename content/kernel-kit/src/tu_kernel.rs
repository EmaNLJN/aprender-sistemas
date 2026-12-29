// Este es el único archivo que hay que completar. Son seis funciones, una por etapa.
// Después de cada una, corré cargo run: el kernel llega hasta donde pueda, y te dice qué falta.

use crate::maquina::programas::{DESDE, HASTA, mostrar_memoria};

// ETAPA 1 · La pantalla
// Es la misma función de «Una letra en la pantalla». Esta vez, pantalla es la de verdad.
// Cada lugar son dos números: primero la letra, y después su color.
pub fn poner_letra(pantalla: &mut [u8], lugar: usize, letra: u8, color: u8) {
    todo!("etapa 1, la pantalla")
}

// ETAPA 2 · La tabla
// Es la de «Todo en un solo número»: 128 si existe, el nivel en los cables de 64 y 32,
// 16 siempre, 8 si guarda un programa, y 2 siempre.
pub fn permisos(nivel: u8, es_programa: bool) -> u8 {
    todo!("etapa 2, la tabla")
}

// ETAPA 3 · El timbre
// Para cada timbre, el procesador quiere saber a qué dirección saltar. Pero la pide cortada
// en tres: los 16 cables de abajo, los 16 que siguen, y los 32 de arriba.
// 16 cables son 65536 números distintos, y 32, 4294967296.
pub fn partir(direccion: u64) -> [u64; 3] {
    todo!("etapa 3, el timbre")
}

// ETAPA 4 · Las páginas
// La página 0 es la del kernel: está, y se puede escribir. La 1 es la de los programas:
// está, se puede escribir, y la pueden usar ellos. Las demás no están: 0.
// El cable de 1 dice si está; el de 2, si se puede escribir; el de 4, si es para programas.
pub fn permisos_de_pagina(pagina: usize) -> u64 {
    todo!("etapa 4, las páginas")
}

// ETAPA 5 · Los pedidos
// Un programa hace un pedido. El 1 es mostrar las letras que hay en su memoria: empiezan en
// desde, y son cuantas. Los demás números no existen.
// La memoria de los programas va de DESDE a HASTA - 1. Si el pedido no existe, o alguna letra
// queda afuera, entregá None. Si está bien, llamá a mostrar_memoria(desde, cuantas)
// y entregá Some(cuantas). Desconfiá: los números los eligió el programa.
pub fn atender_pedido(numero: u64, desde: u64, cuantas: u64) -> Option<u64> {
    todo!("etapa 5, los pedidos")
}

// ETAPA 6 · El tramposo
// Algo tocó una página prohibida, y el procesador frenó todo. Si fue un programa, hay que
// cerrarlo y seguir: true. Si fue el kernel, no se puede confiar en nada más: false.
// quien es un número que el procesador deja anotado: sus dos últimos cables son el ring
// de quien estaba corriendo.
pub fn cerrar_y_seguir(quien: u64) -> bool {
    todo!("etapa 6, el tramposo")
}
