fn apagar(tablero: u32, luz: u32) -> u32 {
    tablero & !(1 << luz)
}