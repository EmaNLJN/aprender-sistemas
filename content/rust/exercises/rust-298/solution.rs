fn renglones(direccion: u64) -> [u64; 4] {
    [
        direccion >> 39 & 511,
        direccion >> 30 & 511,
        direccion >> 21 & 511,
        direccion >> 12 & 511,
    ]
}