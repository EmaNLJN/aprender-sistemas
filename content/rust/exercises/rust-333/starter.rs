fn traducir(tablas: &[[usize; 4]], direccion: usize, escribe: bool) -> Result<usize, usize> {
    todo!("Ok(casa), o Err(nota)")
}

// Ya está hecha: tres tablas. La 0 es la de arriba. 0x47 es el marco 4, con permisos 7.
const TORRE: [[usize; 4]; 3] = [
    [0x17, 0x25, 0x96, 0x17],
    [0x47, 0x55, 0, 0x63],
    [0x77, 0, 0, 0],
];