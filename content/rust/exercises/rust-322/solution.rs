fn cuantas_necesita(usos: &[usize], rato: usize) -> usize {
    let mut vistas: Vec<usize> = vec![];
    for pagina in &usos[comienzo(usos, rato)..] {
        if !vistas.contains(pagina) {
            vistas.push(*pagina);
        }
    }
    vistas.len()
}

fn cuantos_corren(programas: &[Vec<usize>], rato: usize, marcos: usize) -> usize {
    let mut quedan = marcos;
    let mut cuantos = 0;
    for programa in programas {
        let necesita = cuantas_necesita(programa, rato);
        if necesita <= quedan {
            quedan = quedan - necesita;
            cuantos = cuantos + 1;
        }
    }
    cuantos
}

// Ya está hecha: en qué lugar empieza el último rato. Si hubo menos usos, en el 0.
fn comienzo(usos: &[usize], rato: usize) -> usize {
    if usos.len() > rato {
        usos.len() - rato
    } else {
        0
    }
}