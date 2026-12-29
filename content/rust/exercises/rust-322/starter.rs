fn cuantas_necesita(usos: &[usize], rato: usize) -> usize {
    todo!("distintas, en el último rato")
}

fn cuantos_corren(programas: &[Vec<usize>], rato: usize, marcos: usize) -> usize {
    todo!("¿quiénes entran?")
}

// Ya está hecha: en qué lugar empieza el último rato. Si hubo menos usos, en el 0.
fn comienzo(usos: &[usize], rato: usize) -> usize {
    if usos.len() > rato {
        usos.len() - rato
    } else {
        0
    }
}