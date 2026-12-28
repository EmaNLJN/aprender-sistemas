fn bien_guardadas(pasos: &[i32]) -> bool {
    let mut abiertas: Vec<i32> = Vec::new();
    let mut bien = true;
    for i in 0..pasos.len() {
        if pasos[i] > 0 {
            abiertas.push(pasos[i]);
        } else {
            if abiertas.len() > 0 && abiertas[abiertas.len() - 1] == -pasos[i] {
                abiertas.pop();
            } else {
                bien = false;
            }
        }
    }
    bien && abiertas.len() == 0
}