fn cuantas_se_liberan(guarda: &[usize], sueltan: &[usize]) -> usize {
    let mut usos = vec![1; guarda.len()];
    for &guardada in &guarda[1..] {
        if guardada != 0 {
            usos[guardada] += 1;
        }
    }
    let mut soltada = vec![false; guarda.len()];
    let mut liberadas = 0;
    for &caja in sueltan {
        if soltada[caja] {
            continue;
        }
        soltada[caja] = true;
        let mut pierde_un_uso = caja;
        while pierde_un_uso != 0 {
            usos[pierde_un_uso] -= 1;
            if usos[pierde_un_uso] > 0 {
                break;
            }
            liberadas += 1;
            pierde_un_uso = guarda[pierde_un_uso];
        }
    }
    liberadas
}
