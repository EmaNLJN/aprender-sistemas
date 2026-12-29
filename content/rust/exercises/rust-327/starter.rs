fn pedir(libres: &mut Vec<(usize, usize)>, largo: usize) -> Option<usize> {
    todo!("elegir, y cortar")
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