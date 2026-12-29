struct Recuerdo {
    pagina: usize,
    marco: usize,
}

fn buscar(recuerdos: &[Recuerdo], pagina: usize) -> Option<usize> {
    for recuerdo in recuerdos {
        if recuerdo.pagina == pagina {
            return Some(recuerdo.marco);
        }
    }
    None
}

// Ya está hecho: tres recuerdos. Lo usan las pruebas.
fn papelito() -> Vec<Recuerdo> {
    vec![
        Recuerdo { pagina: 7, marco: 1 },
        Recuerdo { pagina: 2, marco: 5 },
        Recuerdo { pagina: 5, marco: 9 },
    ]
}