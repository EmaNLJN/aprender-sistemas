fn recorrer(tablas: &[[usize; 4]], direccion: usize) -> Option<usize> {
    let mut actual = 0;
    for corrimiento in [8, 6, 4] {
        todo!("el renglón, y a dónde manda");
    }
    Some(actual << 4 | direccion & 15)
}

// Ya está hecho: cinco tablas de cuatro renglones. Lo usan las pruebas.
const EDIFICIO: [[usize; 4]; 5] = [
    [0, 2, 1, 0],
    [4, 0, 0, 0],
    [0, 0, 3, 0],
    [9, 0, 0, 7],
    [0, 0, 5, 0],
];