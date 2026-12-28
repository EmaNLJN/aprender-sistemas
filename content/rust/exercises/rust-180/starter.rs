fn torneo(equipos: &[i32]) -> Vec<i32> {
    let partidos = equipos.len() - 1;
    let mut arbol = vec![0; partidos];
    for i in 0..equipos.len() {
        arbol.push(equipos[i]);
    }
    let mut i = partidos;
    while i > 0 {
        i = i - 1;
        todo!("quién gana el partido i")
    }
    arbol
}