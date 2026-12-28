fn pasan(turnos: &[i32]) -> Vec<i32> {
    let mut fila: Vec<i32> = Vec::new();
    let mut proximo = 0;
    let mut atendidos: Vec<i32> = Vec::new();
    for i in 0..turnos.len() {
        if turnos[i] == 0 {
            atendidos.push(fila[proximo]);
            proximo = proximo + 1;
        } else {
            fila.push(turnos[i]);
        }
    }
    atendidos
}