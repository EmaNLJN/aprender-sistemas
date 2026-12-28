fn torneo(equipos: &[i32]) -> Vec<i32> {
    let partidos = equipos.len() - 1;
    let mut arbol = vec![0; partidos];
    for i in 0..equipos.len() {
        arbol.push(equipos[i]);
    }
    let mut i = partidos;
    while i > 0 {
        i = i - 1;
        if arbol[2 * i + 1] > arbol[2 * i + 2] {
            arbol[i] = arbol[2 * i + 1];
        } else {
            arbol[i] = arbol[2 * i + 2];
        }
    }
    arbol
}