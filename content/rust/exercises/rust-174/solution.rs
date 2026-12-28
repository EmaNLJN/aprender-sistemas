fn choques(documentos: &[usize]) -> i32 {
    let mut usado = vec![false; 10];
    let mut choques = 0;
    for i in 0..documentos.len() {
        let cajon = documentos[i] % 10;
        if usado[cajon] {
            choques = choques + 1;
        }
        usado[cajon] = true;
    }
    choques
}