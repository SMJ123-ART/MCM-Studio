import unittest
from tribody.research_drafts import structured, MODEL
from tribody.providers import Failure


class DraftTests(unittest.TestCase):
    def test_choice_preserves_scoped_inputs(self):
        item = dict.fromkeys(MODEL, 'valid')
        item.update(way='param', expression='V/Q', bindings='V=800,Q=50', basis='题面', difficulty='检查单位是否一致', extra='skip')
        result = structured('choices', dict(items=[item, item, dict(item, formula='')]))
        self.assertEqual(len(result['items']), 1)
        self.assertEqual(result['items'][0]['expression'], 'V/Q')
        self.assertEqual(result['items'][0]['difficulty'], '检查单位是否一致')
        self.assertNotIn('extra', result['items'][0])

    def test_missing_parameter_never_replaced_by_guessed_values(self):
        item = dict.fromkeys(MODEL, 'valid')
        item.update(way='param', expression='a*b')
        result = structured('choices', dict(items=[item]))['items'][0]
        self.assertEqual(result['way'], 'custom')
        self.assertNotIn('bindings', result)

    def test_no_model_without_a_formula(self):
        with self.assertRaises(Failure):
            structured('choices', {'items':[{}, {'name':'模型'}]})

    def test_incomplete_report_rejected(self):
        with self.assertRaises(Failure):
            structured('report', dict(heading='Report', sections=['draft']*8))
        report=structured('report',dict(heading='Report', sections=['draft']*9))
        self.assertEqual(len(report['sections']),9)
