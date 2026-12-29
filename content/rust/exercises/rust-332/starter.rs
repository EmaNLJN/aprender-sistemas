struct Maquina {
    programas: usize,
    turno: usize,
}

fn repartir(maquinas: &mut [Maquina], tics: usize) -> Vec<(usize, usize)> {
    todo!("un turno adentro de otro")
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