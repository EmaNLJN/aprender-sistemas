fn mover_cursor(cursor: usize, letra: u8, ancho: usize) -> usize {
    if letra == b'\n' {
        return (cursor / ancho + 1) * ancho;
    }
    cursor + 1
}