struct Kernel {
    registros: [u32; 3],
    fichas: Vec<[u32; 3]>,
    faltan: Vec<u32>,
    actual: usize,
}

fn atender_tic(kernel: &mut Kernel) -> Option<usize> {
    kernel.fichas[kernel.actual] = kernel.registros;
    for i in 0..kernel.faltan.len() {
        if kernel.faltan[i] > 0 {
            kernel.faltan[i] = kernel.faltan[i] - 1;
        }
    }
    if let Some(entra) = proximo_despierto(&kernel.faltan, kernel.actual) {
        kernel.registros = kernel.fichas[entra];
        kernel.actual = entra;
        return Some(entra);
    }
    None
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