fn torcidas(izquierda: &[usize], derecha: &[usize], altura: &[i32]) -> Vec<usize> {
    let mut quienes: Vec<usize> = Vec::new();
    for i in 1..altura.len() {
        let de_izquierda = altura[izquierda[i]];
        let de_derecha = altura[derecha[i]];
        if de_derecha - de_izquierda > 1 || de_izquierda - de_derecha > 1 {
            quienes.push(i);
        }
    }
    quienes
}