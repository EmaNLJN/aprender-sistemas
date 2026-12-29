struct Bar {
    mesas: Vec<usize>,
    ultima_vez: Vec<u32>,
    lugares: usize,
    reloj: u32,
}

fn usar(bar: &mut Bar, pagina: usize) -> bool {
    bar.reloj = bar.reloj + 1;
    for i in 0..bar.mesas.len() {
        if bar.mesas[i] == pagina {
            bar.ultima_vez[i] = bar.reloj;
            return true;
        }
    }
    if bar.mesas.len() < bar.lugares {
        bar.mesas.push(pagina);
        bar.ultima_vez.push(bar.reloj);
        return false;
    }
    let mut elegida = 0;
    for i in 0..bar.mesas.len() {
        if bar.ultima_vez[i] < bar.ultima_vez[elegida] {
            elegida = i;
        }
    }
    bar.mesas[elegida] = pagina;
    bar.ultima_vez[elegida] = bar.reloj;
    false
}

// Ya está hecho: un bar vacío. Lo usan las pruebas.
fn abrir(lugares: usize) -> Bar {
    Bar { mesas: vec![], ultima_vez: vec![], lugares, reloj: 0 }
}