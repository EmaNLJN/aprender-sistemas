fn campo(numero: u32, desde: u32, cuantos: u32) -> u32 {
    (numero >> desde) & ((1 << cuantos) - 1)
}