struct Kernel {
    registros: [u32; 3],
    fichas: Vec<[u32; 3]>,
    faltan: Vec<u32>,
    actual: usize,
}

fn atender_tic(kernel: &mut Kernel) -> Option<usize> {
    todo!("la foto, el reloj, la ronda y el cambio")
}

// Ya está hecha: entrega el primero que esté despierto, desde el que sigue.
fn proximo_despierto(faltan: &[u32], actual: usize) -> Option<usize> {
    for paso in 1..faltan.len() + 1 {
        let candidato = (actual + paso) % faltan.len();
        if faltan[candidato] == 0 {
            return Some(candidato);
        }
    }
    None
}