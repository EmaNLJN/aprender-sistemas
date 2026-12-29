fn que_tecla(codigo: u8, mayusculas: &mut bool) -> Option<char> {
    if codigo == 42 {
        *mayusculas = true;
    }
    if codigo == 170 {
        *mayusculas = false;
    }
    letra(codigo, *mayusculas)
}

// Ya está hecha: qué letra tiene cada tecla, chica o grande.
fn letra(codigo: u8, grande: bool) -> Option<char> {
    match (codigo, grande) {
        (30, false) => Some('a'),
        (30, true) => Some('A'),
        (48, false) => Some('b'),
        (48, true) => Some('B'),
        (2, false) => Some('1'),
        (2, true) => Some('!'),
        _ => None,
    }
}