fn cuando_termina(faltan: &[u64], turno: u64, cual: usize) -> u64 {
    let vueltas = faltan[cual].div_ceil(turno);
    let mut pasos = 0;
    for (lugar, &falta) in faltan.iter().enumerate() {
        let turnos = if lugar <= cual { vueltas } else { vueltas - 1 };
        pasos += falta.min(turnos * turno);
    }
    pasos
}
