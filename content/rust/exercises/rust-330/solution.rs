fn lecturas(invitado: usize, anfitrion: usize) -> usize {
    let mut total = 0;
    for _piso in 0..invitado {
        total = total + anfitrion + 1;
    }
    total + anfitrion
}