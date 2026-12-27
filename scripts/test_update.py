import unittest
from unittest.mock import patch
from update import read_models, read_plans, refresh


class Rates(unittest.TestCase):
    def test_text_rates(self):
        sample = dict(id='test/model', name='Test: Model', context_length=128000,
                      architecture=dict(input_modalities=['text'], output_modalities=['text']),
                      pricing=dict(prompt='0.000002', completion='0.00001'))
        rows = read_models({'data': [sample, dict(sample, id='test/model:batch'),
                            dict(sample, pricing=dict(prompt='-1', completion='-1')),
                            dict(sample, pricing=dict(prompt='0', completion='1', request='1'))]})
        self.assertEqual(rows, [dict(id='test/model', name='Model', input=2,
                                    output=10, context=128000)])

    def test_monthly_only(self):
        text = '<script>Price: $4/month</script>Price: <b>$25/month</b>'
        self.assertEqual(read_plans(text, 'plus')['plans'][0]['monthly'], 25)
        with self.assertRaises(ValueError):
            read_plans('Price: $240/year', 'plus')
        with self.assertRaises(ValueError):
            read_plans('Price: $20/month Price: $25/month', 'plus')

    def test_preserves_old_timestamp(self):
        with patch('update.fetch', return_value='unavailable'), patch('builtins.print'):
            fallback = refresh('plus', {'checked': 'yesterday'})
        self.assertEqual(fallback, {'checked': 'yesterday', 'retained': True})


if __name__ == '__main__':
    unittest.main()
