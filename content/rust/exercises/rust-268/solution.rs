fn casa_real(mapa: &[usize], direccion: usize) -> usize {
    let pagina = direccion / 4096;
    let resto = direccion % 4096;
    mapa[pagina] * 4096 + resto
}