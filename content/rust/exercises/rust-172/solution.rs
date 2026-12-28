fn con_dos_pilas(turnos: &[i32]) -> Vec<i32> {
    let mut entrada: Vec<i32> = Vec::new();
    let mut salida: Vec<i32> = Vec::new();
    let mut atendidos: Vec<i32> = Vec::new();
    for i in 0..turnos.len() {
        if turnos[i] == 0 {
            if salida.len() == 0 {
                while entrada.len() > 0 {
                    salida.push(entrada[entrada.len() - 1]);
                    entrada.pop();
                }
            }
            atendidos.push(salida[salida.len() - 1]);
            salida.pop();
        } else {
            entrada.push(turnos[i]);
        }
    }
    atendidos
}