struct Agenda {
    lugares: [Option<usize>; 3],
    turno: usize,
}

fn pedir(agenda: &mut Agenda, pagina: usize) -> bool {
    if agenda.lugares.contains(&Some(pagina)) {
        return true;
    }
    agenda.lugares[agenda.turno] = Some(pagina);
    agenda.turno = (agenda.turno + 1) % 3;
    false
}

// Ya está hecha: una agenda vacía. La usan las pruebas.
fn nueva() -> Agenda {
    Agenda { lugares: [None; 3], turno: 0 }
}