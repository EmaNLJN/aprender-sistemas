fn partir(direccion: u32, cables: u32) -> (u32, u32) {
    (direccion >> cables, direccion & ((1 << cables) - 1))
}