fn marco_de(tablas: &[[usize; 4]], direccion: usize) -> Option<usize> {
    let mut actual = 0;
    for corrimiento in [4, 6] {
        let siguiente = tablas[actual][direccion >> corrimiento & 3];
        if siguiente == 0 {
            return None;
        }
        actual = siguiente;
    }
    Some(actual << 4 | direccion & 15)
}

// Ya están hechas: las tres tablas que usan las pruebas.
const PISOS: [[usize; 4]; 3] = [[0, 1, 2, 0], [0, 8, 6, 0], [0, 3, 4, 0]];