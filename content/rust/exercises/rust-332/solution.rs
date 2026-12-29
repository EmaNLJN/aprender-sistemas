struct Maquina {
    programas: usize,
    turno: usize,
}

fn repartir(maquinas: &mut [Maquina], tics: usize) -> Vec<(usize, usize)> {
    let mut historia = vec![];
    let mut desde = 0;
    for _tic in 0..tics {
        if let Some(cual) = proxima_con_programas(maquinas, desde) {
            historia.push((cual, maquinas[cual].turno));
            maquinas[cual].turno = (maquinas[cual].turno + 1) % maquinas[cual].programas;
            desde = cual + 1;
        }
    }
    historia
}

// Ya está hecha: la primera máquina con programas, buscando desde un lugar, y dando la vuelta.
fn proxima_con_programas(maquinas: &[Maquina], desde: usize) -> Option<usize> {
    for paso in 0..maquinas.len() {
        let cual = (desde + paso) % maquinas.len();
        if maquinas[cual].programas > 0 {
            return Some(cual);
        }
    }
    None
}