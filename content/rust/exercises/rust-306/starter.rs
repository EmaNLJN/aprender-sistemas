struct Agenda {
    lugares: [Option<usize>; 3],
    turno: usize,
}

fn pedir(agenda: &mut Agenda, pagina: usize) -> bool {
    todo!("¿está? si no, le toca al del turno")
}

// Ya está hecha: una agenda vacía. La usan las pruebas.
fn nueva() -> Agenda {
    Agenda { lugares: [None; 3], turno: 0 }
}