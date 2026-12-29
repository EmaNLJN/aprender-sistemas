fn permisos(nivel: u8, es_programa: bool) -> u8 {
    let mut numero = 146 + nivel * 32;
    if es_programa {
        numero = numero + 8;
    }
    numero
}