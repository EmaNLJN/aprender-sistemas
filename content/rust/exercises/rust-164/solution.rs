fn arriba(turnos: &[i32]) -> i32 {
    let mut pila: Vec<i32> = Vec::new();
    for i in 0..turnos.len() {
        if turnos[i] == 0 {
            pila.pop();
        } else {
            pila.push(turnos[i]);
        }
    }
    pila[pila.len() - 1]
}