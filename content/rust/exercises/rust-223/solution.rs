fn juntar_libros(mios: Vec<i32>, tuyos: Vec<i32>) -> Vec<i32> {
    let mut estante = mios;
    for i in 0..tuyos.len() {
        estante.push(tuyos[i]);
    }
    estante
}