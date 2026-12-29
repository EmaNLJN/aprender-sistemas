// Con el renglón de abajo, un Renglon se copia solo, como un número.
#[derive(Clone, Copy)]
struct Renglon {
    destino: usize,
    es_pagina: bool,
}

fn traducir_torre(tablas: &[[Renglon; 4]], direccion: usize) -> Option<usize> {
    let mut actual = 0;
    for corrimiento in [8, 6, 4] {
        let renglon = tablas[actual][direccion >> corrimiento & 3];
        if renglon.es_pagina {
            return Some(renglon.destino << corrimiento | direccion & ((1 << corrimiento) - 1));
        }
        if renglon.destino == 0 {
            return None;
        }
        actual = renglon.destino;
    }
    None
}

const NADA: Renglon = Renglon { destino: 0, es_pagina: false };

fn tabla(numero: usize) -> Renglon {
    Renglon { destino: numero, es_pagina: false }
}

fn pagina(numero: usize) -> Renglon {
    Renglon { destino: numero, es_pagina: true }
}

// Ya está hecha: la torre que usan las pruebas. El renglón 2 de arriba es una página gigante,
// y el 1 de la tabla 1, una grande.
fn torre() -> Vec<[Renglon; 4]> {
    vec![
        [NADA, tabla(1), pagina(3), NADA],
        [tabla(2), pagina(5), NADA, NADA],
        [NADA, pagina(9), pagina(6), pagina(0)],
    ]
}