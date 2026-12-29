fn tic(restantes: &mut [u32]) -> Vec<usize> {
    let mut despiertos = Vec::new();
    for i in 0..restantes.len() {
        if restantes[i] > 0 {
            restantes[i] = restantes[i] - 1;
            if restantes[i] == 0 {
                despiertos.push(i);
            }
        }
    }
    despiertos
}