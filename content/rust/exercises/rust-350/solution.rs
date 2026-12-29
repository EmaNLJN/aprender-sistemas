fn participan(papelitos: &[i32]) -> Vec<i32> {
    let mut copia = papelitos.to_vec();
    copia.sort();
    copia.dedup();
    copia
}