fn alinear(direccion: u32, paso: u32) -> u32 {
    (direccion + (paso - 1)) & !(paso - 1)
}