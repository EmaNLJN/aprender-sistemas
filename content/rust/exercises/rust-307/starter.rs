struct Nucleo {
    recuerdos: Vec<(usize, usize)>,
    interrumpido: u32,
}

fn mudar(mapa: &mut [usize], nucleos: &mut [Nucleo], pagina: usize, marco: usize) -> usize {
    todo!("el mapa, y los que la recuerdan")
}

// Ya está hecha: tres núcleos, cada uno con sus recuerdos. La usan las pruebas.
fn nucleos() -> Vec<Nucleo> {
    vec![
        Nucleo { recuerdos: vec![(0, 4), (1, 5)], interrumpido: 0 },
        Nucleo { recuerdos: vec![(2, 6)], interrumpido: 0 },
        Nucleo { recuerdos: vec![(1, 5)], interrumpido: 0 },
    ]
}