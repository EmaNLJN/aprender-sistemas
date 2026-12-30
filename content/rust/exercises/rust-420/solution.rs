fn donde_se_juntan(siguiente: &[usize], una: usize, otra: usize) -> usize {
    let mut es_de_la_primera = vec![false; siguiente.len()];
    let mut eslabon = una;
    while eslabon != 0 {
        es_de_la_primera[eslabon] = true;
        eslabon = siguiente[eslabon];
    }
    eslabon = otra;
    while eslabon != 0 && !es_de_la_primera[eslabon] {
        eslabon = siguiente[eslabon];
    }
    eslabon
}
