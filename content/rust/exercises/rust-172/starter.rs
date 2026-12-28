fn con_dos_pilas(turnos: &[i32]) -> Vec<i32> {
    let mut entrada: Vec<i32> = Vec::new();
    let mut salida: Vec<i32> = Vec::new();
    let mut atendidos: Vec<i32> = Vec::new();
    for i in 0..turnos.len() {
        if turnos[i] == 0 {
            todo!("la mudanza, si hace falta");
            atendidos.push(salida[salida.len() - 1]);
            salida.pop();
        } else {
            entrada.push(turnos[i]);
        }
    }
    atendidos
}