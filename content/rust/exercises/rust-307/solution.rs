struct Nucleo {
    recuerdos: Vec<(usize, usize)>,
    interrumpido: u32,
}

fn mudar(mapa: &mut [usize], nucleos: &mut [Nucleo], pagina: usize, marco: usize) -> usize {
    mapa[pagina] = marco;
    let mut avisados = 0;
    for nucleo in nucleos {
        let antes = nucleo.recuerdos.len();
        nucleo.recuerdos.retain(|recuerdo| recuerdo.0 != pagina);
        if nucleo.recuerdos.len() < antes {
            nucleo.interrumpido = nucleo.interrumpido + 1;
            avisados = avisados + 1;
        }
    }
    avisados
}

// Ya está hecha: tres núcleos, cada uno con sus recuerdos. La usan las pruebas.
fn nucleos() -> Vec<Nucleo> {
    vec![
        Nucleo { recuerdos: vec![(0, 4), (1, 5)], interrumpido: 0 },
        Nucleo { recuerdos: vec![(2, 6)], interrumpido: 0 },
        Nucleo { recuerdos: vec![(1, 5)], interrumpido: 0 },
    ]
}