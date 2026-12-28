fn bien_guardadas(pasos: &[i32]) -> bool {
    let mut abiertas: Vec<i32> = Vec::new();
    let mut bien = true;
    for i in 0..pasos.len() {
        if pasos[i] > 0 {
            abiertas.push(pasos[i]);
        } else {
            todo!("cerrar la de arriba, o avisar que está mal")
        }
    }
    bien && abiertas.len() == 0
}