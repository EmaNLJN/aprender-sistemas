fn casa_de_verdad(invitado: &[usize], anfitrion: &[usize], direccion: usize) -> usize {
    let pagina = direccion / 4096;
    let lugar = direccion % 4096;
    let marco = invitado[pagina];
    anfitrion[marco] * 4096 + lugar
}