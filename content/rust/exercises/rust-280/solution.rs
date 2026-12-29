struct Programa {
    urgencia: u32,
    espera: u32,
}

fn elegir(programas: &mut [Programa]) -> usize {
    let mut elegido = 0;
    for i in 1..programas.len() {
        if programas[i].urgencia + programas[i].espera > programas[elegido].urgencia + programas[elegido].espera {
            elegido = i;
        }
    }
    for i in 0..programas.len() {
        programas[i].espera = programas[i].espera + 1;
    }
    programas[elegido].espera = 0;
    elegido
}

// Ya está hecha: arma un programa por cada urgencia, y entrega a quién le tocó en cada turno.
// La usan las pruebas.
fn a_quien_le_toco(urgencias: &[u32], cuantos: usize) -> Vec<usize> {
    let mut programas = Vec::new();
    for i in 0..urgencias.len() {
        programas.push(Programa { urgencia: urgencias[i], espera: 0 });
    }
    let mut elegidos = Vec::new();
    for _ in 0..cuantos {
        elegidos.push(elegir(&mut programas));
    }
    elegidos
}