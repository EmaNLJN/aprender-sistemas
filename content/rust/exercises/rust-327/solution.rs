fn pedir(libres: &mut Vec<(usize, usize)>, largo: usize) -> Option<usize> {
    let mut mejor = (0, usize::MAX);
    for i in 0..libres.len() {
        if libres[i].1 >= largo && libres[i].1 < mejor.1 {
            mejor = libres[i];
        }
    }
    if mejor.1 == usize::MAX {
        return None;
    }
    libres.retain(|otro| *otro != mejor);
    while mejor.1 > largo {
        mejor.1 = mejor.1 / 2;
        libres.push((mejor.0 + mejor.1, mejor.1));
    }
    Some(mejor.0)
}

// Ya está hecha: suelta un bloque, y lo une con su compañero mientras se pueda.
fn soltar(libres: &mut Vec<(usize, usize)>, casa: usize, largo: usize) {
    let mut bloque = (casa, largo);
    while libres.contains(&(bloque.0 ^ bloque.1, bloque.1)) {
        let otra = bloque.0 ^ bloque.1;
        libres.retain(|otro| *otro != (otra, bloque.1));
        if otra < bloque.0 {
            bloque.0 = otra;
        }
        bloque.1 = bloque.1 * 2;
    }
    libres.push(bloque);
}