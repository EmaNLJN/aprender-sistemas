fn alturas(izquierda: &[usize], derecha: &[usize]) -> Vec<i32> {
    let mut altura = vec![0; izquierda.len()];
    let mut i = izquierda.len();
    while i > 1 {
        i = i - 1;
        let de_izquierda = altura[izquierda[i]];
        let de_derecha = altura[derecha[i]];
        todo!("la altura de la varilla i")
    }
    altura
}