fn podio(puntos: &[i32]) -> Vec<i32> {
    let mut copia = puntos.to_vec();
    copia.sort();
    copia.reverse();
    copia.truncate(3);
    copia
}